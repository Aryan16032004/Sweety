import { useCallback, useEffect, useState } from 'react';
import api from '../api/axios';
import Navbar from '../components/Navbar';
import ReadingForm from '../components/ReadingForm';
import ReadingList from '../components/ReadingList';
import { getTodayDateString } from '../utils/date';

export default function DashboardPage() {
  const [selectedDate, setSelectedDate] = useState(() => getTodayDateString());
  const [readings, setReadings] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editingReading, setEditingReading] = useState(null);

  const fetchReadings = useCallback(async (date) => {
    if (!date) return;
    setIsLoading(true);
    setListError('');

    try {
      const response = await api.get('/readings', { params: { date } });
      setReadings(response.data.data || []);
    } catch (err) {
      setListError(
        err.response?.data?.error || 'Could not load readings for this date.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReadings(selectedDate);
  }, [selectedDate, fetchReadings]);

  const handleDateChange = (nextDate) => {
    setFormError('');
    setSelectedDate(nextDate);
  };

  const handleSaveReading = async (payload) => {
    setFormError('');
    setIsSubmitting(true);

    try {
      if (editingReading) {
        await api.put(`/readings/${editingReading.id}`, payload);
        setEditingReading(null);
      } else {
        await api.post('/readings', payload);
      }

      // If the user edited a reading's date, switch the view to that date; otherwise refresh current date
      if (payload.reading_date && payload.reading_date !== selectedDate) {
        setSelectedDate(payload.reading_date);
      } else {
        await fetchReadings(selectedDate);
      }

      return true;
    } catch (err) {
      setFormError(
        err.response?.data?.error || 'Could not save reading. Please try again.'
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteReading = async (id) => {
    setListError('');
    try {
      await api.delete(`/readings/${id}`);
      if (editingReading && editingReading.id === id) {
        setEditingReading(null);
        setFormError('');
      }
      await fetchReadings(selectedDate);
    } catch (err) {
      setListError(
        err.response?.data?.error || 'Could not delete reading. Please try again.'
      );
    }
  };

  const handleStartEdit = (reading) => {
    setFormError('');
    setEditingReading(reading);
  };

  const handleCancelEdit = () => {
    setFormError('');
    setEditingReading(null);
  };

  return (
    <div className="page-shell">
      <Navbar />

      <main className="container">
        <div className="page-header">
          <h1>Dashboard</h1>
          <p className="subtitle">Log and manage your daily glucose readings</p>
        </div>

        <ReadingForm
          selectedDate={selectedDate}
          onDateChange={handleDateChange}
          editingReading={editingReading}
          onSubmit={handleSaveReading}
          onCancelEdit={handleCancelEdit}
          serverError={formError}
          isSubmitting={isSubmitting}
        />

        <ReadingList
          selectedDate={selectedDate}
          readings={readings}
          isLoading={isLoading}
          error={listError}
          onEdit={handleStartEdit}
          onDelete={handleDeleteReading}
        />
      </main>
    </div>
  );
}
